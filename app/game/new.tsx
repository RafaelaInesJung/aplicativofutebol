import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator, Alert, Image, Platform, TextInput } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';

type Member = {
    user_id: string;
    full_name: string;
    role: string;
    level: number;
    avatar_url?: string;
};

import { useTheme } from '../../context/ThemeContext';

export default function NewMatchScreen() {
    const { groupId, groupName } = useLocalSearchParams();
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [selectedSport, setSelectedSport] = useState('Futsal');
    const [scheduledDate, setScheduledDate] = useState('');
    const [scheduledTime, setScheduledTime] = useState('');
    const [location, setLocation] = useState('');
    const { theme, colors } = useTheme();

    const handleScheduleMatch = async () => {
        if (!scheduledDate || !scheduledTime || !location) {
            Alert.alert('Campos Obrigatórios', 'Por favor, preencha a data, hora e o local.');
            return;
        }

        setCreating(true);
        try {
            // Combine date and time
            // Assuming format DD/MM/YYYY and HH:mm
            const [day, month, year] = scheduledDate.split('/');
            const [hour, minute] = scheduledTime.split(':');

            // ISO format conversion for Supabase
            // Note: This is a simple conversion, might need better validation
            const scheduled_at = new Date(`${year}-${month}-${day}T${hour}:${minute}:00`).toISOString();

            const { data: matchData, error: matchError } = await supabase
                .from('matches')
                .insert({
                    group_id: groupId,
                    status: 'open',
                    sport: selectedSport,
                    scheduled_at: scheduled_at,
                    location: location
                })
                .select()
                .single();

            if (matchError) throw matchError;

            Alert.alert('Sucesso', 'Partida marcada com sucesso!');
            router.replace(`/team/${groupId}`);

        } catch (error: any) {
            console.error(error);
            Alert.alert('Erro ao marcar partida', 'Verifique os dados informados (Data: DD/MM/AAAA, Hora: HH:MM)');
        } finally {
            setCreating(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <AppHeader
                title="MARCAR PARTIDA"
                showBack={true}
            />
            <ResponsiveContainer>
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <View style={styles.heroSection}>
                        <View style={styles.heroContent}>
                            <View style={[styles.heroIconCircle, { backgroundColor: '#fff', borderColor: Colors.brand.gold }]}>
                                <Text style={styles.heroIconText}>📅</Text>
                            </View>
                            <View>
                                <Text style={styles.heroTitle}>NOVA PARTIDA</Text>
                                <Text style={[styles.heroSubtitle, { color: colors.subText }]}>{groupName}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>MODALIDADE</Text>
                        <View style={styles.sportSelector}>
                            {['Futsal', 'Fut 7', 'Futebol'].map((sport) => (
                                <Pressable
                                    key={sport}
                                    style={[
                                        styles.sportChip,
                                        selectedSport === sport && styles.sportChipSelected
                                    ]}
                                    onPress={() => setSelectedSport(sport)}
                                >
                                    <Text style={[
                                        styles.sportChipText,
                                        selectedSport === sport && styles.sportChipTextSelected
                                    ]}>
                                        {sport}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    </View>

                    <View style={styles.form}>
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>DATA (DD/MM/AAAA)</Text>
                            <TextInput
                                style={styles.input}
                                value={scheduledDate}
                                onChangeText={setScheduledDate}
                                placeholder="Ex: 15/01/2026"
                                placeholderTextColor="#666"
                                keyboardType="numeric"
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>HORÁRIO (HH:MM)</Text>
                            <TextInput
                                style={styles.input}
                                value={scheduledTime}
                                onChangeText={setScheduledTime}
                                placeholder="Ex: 20:30"
                                placeholderTextColor="#666"
                                keyboardType="numeric"
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>LOCAL / QUADRA</Text>
                            <TextInput
                                style={styles.input}
                                value={location}
                                onChangeText={setLocation}
                                placeholder="Ex: Arena Soccer Central"
                                placeholderTextColor="#666"
                            />
                        </View>
                    </View>
                </ScrollView>

                <View style={styles.footer}>
                    <Pressable
                        style={styles.startButton}
                        onPress={handleScheduleMatch}
                        disabled={creating}
                    >
                        {creating ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <Text style={styles.startButtonText}>MARCAR PARTIDA</Text>
                        )}
                    </Pressable>
                </View>
            </ResponsiveContainer>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: Platform.OS === 'web' ? 40 : 20,
        paddingTop: 32,
        paddingBottom: 120,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 32,
    },
    heroContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    heroIconCircle: {
        width: 60,
        height: 60,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
    },
    heroIconText: {
        fontSize: 24,
    },
    heroTitle: {
        fontSize: 24,
        fontWeight: '900',
        color: '#fff',
        letterSpacing: -0.5,
    },
    heroSubtitle: {
        fontSize: 14,
        fontWeight: '600',
    },
    section: {
        marginBottom: 32,
    },
    sectionLabel: {
        color: Colors.brand.gold,
        fontSize: 12,
        fontWeight: '900',
        marginBottom: 16,
        letterSpacing: 1,
    },
    sportSelector: {
        flexDirection: 'row',
        gap: 12,
    },
    sportChip: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.3)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
    },
    sportChipSelected: {
        backgroundColor: Colors.brand.gold,
        borderColor: Colors.brand.gold,
    },
    sportChipText: {
        color: '#fff',
        fontWeight: '900',
        fontSize: 12,
        textTransform: 'uppercase',
    },
    sportChipTextSelected: {
        color: '#000',
    },
    form: {
        gap: 20,
    },
    inputGroup: {
        gap: 8,
    },
    label: {
        color: '#999',
        fontSize: 12,
        fontWeight: 'bold',
    },
    input: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        padding: 16,
        borderRadius: 16,
        color: '#fff',
        fontSize: 16,
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 24,
        backgroundColor: 'rgba(5, 16, 10, 0.95)',
        borderTopWidth: 1,
        borderTopColor: '#333',
    },
    startButton: {
        backgroundColor: Colors.brand.gold,
        padding: 20,
        borderRadius: 16,
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 6,
    },
    startButtonText: {
        fontWeight: '900',
        color: '#000',
        fontSize: 18,
        letterSpacing: 1,
    },
});
